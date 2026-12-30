import * as THREE from 'three';
import { interceptor } from './kite.ts';
import { capsule } from './petrel.ts';
import { cosmos, saturn } from './orbit.ts';
import { world } from './planets.ts';
import { crossBoundary, passage } from './passage.ts';
import { drawn } from './cel.ts';
import { enemyBody } from './beasts.ts';
import { capsuleShell, courier, ejecta, impactBasin } from './lys.ts';
import { VESSELS, earthship, magpie, shuttle, wing } from './ships.ts';
import type { FilmSet } from './stages.ts';
import { dice, glowSprite, marks, part, Plume, Skin, type V3 } from './toon.ts';
import { chipped, striate } from './mineral.ts';
import { city, icefield } from './vistas.ts';
import { dryWash, iceCoast, melas } from './horizon.ts';
import { bulkhead, haze, many, paint, sheet } from './scenery.ts';
import { dusk, ease, host, ice } from './war.ts';

const { PI, sin, cos, max, min } = Math;
const HOT = '#ff7045',
  COLD = '#86e4ff';

/** Follow Blue Flight down into a gap in the rings. The ice streams past the formation. */
export function pursuit(s: FilmSet): void {
  saturn(dusk(s, 720, [0.35, 0.65, 0.72]), { x: 0.75, y: 0.09, r: 0.5, tilt: -0.23, open: 0.08, dim: 0.68 });
  host(
    s,
    [
      { rate: 'raider', n: 12, at: [280, 185, -3100], box: [3200, 720, 1200], s: 2.4, turn: -0.38 },
      { rate: 'dart', n: 15, at: [0, 30, -1650], box: [1450, 390, 600], s: 1.4, turn: -1.2 },
    ],
    { fire: 0.16 },
  );
  for (const q of [-1, 1]) {
    ice(s, 115, [1600, 425, 7600], [q * 775, -172, -3450], 7, {
      seed: 136 + q,
      big: 0,
      run: [0, 0, 850],
      far: [1040, 2990],
      haze: '#231d36',
      keep: (x, y, _z, r) => Math.hypot(x, y) > 280 + r,
    });
  }
  const blue = s.craft(wing('#e6a733'), 0, 0, 0, PI / 2, 1.17, { thrust: 1.18 });
  const other = s.craft(wing('#7391b2'), 0, 0, 0, PI / 2, 1.08);
  const prey = s.craft(VESSELS.fighter!(), 0, 0, -260, PI / 2, 1.45);
  const crossing = s.craft(VESSELS.fighter!(), 0, 0, 0, -1.34, 1.15);
  const intercept = new THREE.Quaternion();
  const ahead = new THREE.Vector3(1, 0, 0);
  const delta = new THREE.Vector3();
  s.tick(({ t }) => {
    const bank = sin(t * 2.36);
    blue.position.set(62 * bank - 14, -31 + 16 * sin(t * 3.15) + 128 * ease((t - 3.85) / 1.45), 12 - 44 * t - 290 * ease((t - 3.5) / 1.9));
    blue.rotation.set(0, PI / 2 + 0.17 * cos(t * 2.36), 0, 'YXZ');
    blue.rotateZ(0.06 * cos(t * 3.15) + 0.32 * ease((t - 3.7) / 1.1));
    other.position.set(157 - t * 74, 42 * sin(t * 1.6) + 28, 408 - t * 310);
    other.rotation.x = -0.45;
    prey.visible = t < 1.95;
    prey.position.set(60 - 92 * t, 14 + sin(t * 3) * 27, -345);
    prey.rotation.x = t;
    // Turn the airframe into the shot, then roll about its line of fire.
    const lock = ease(t / 0.8) * (1 - ease((t - 1.85) / 0.66));
    intercept.setFromUnitVectors(ahead, delta.subVectors(prey.position, blue.position).normalize());
    blue.quaternion.slerp(intercept, lock);
    blue.rotateX(-0.93 * cos(t * 2.36));
    crossing.position.set(-243 + 98 * t, 57 - 14 * t, -2860 + t * 904);
    crossing.rotation.x = t * 2.6;
    s.roll = 0.11 * sin(t * 2.36 - 0.4);
  });
  for (const gun of marks(blue, 'gun')) for (let i = 0; i < 5; i++) s.fire(gun, prey.position, COLD, 3.2, 0.65 + i * 0.24, 0.08);
  // The third shot skims under the chase camera. Passing through its near
  // plane exposed the two crossed sheets that make up the bolt.
  for (let i = 0; i < 4; i++) {
    const past: V3 = i === 2 ? [89, -26, 370] : [-220 + 134 * i, 10, 370];
    s.beam([300 - 110 * i, 48, -1280], past, HOT, 5.4, 2.44 + i * 0.38, 0.12);
  }
  s.blast(-110, -2, -343, 102, 1.85).blast(176, 6, -424, 128, 4.15);
  s.drift(178, [1140, 610, 1760], 3, '#f5e1bc', [0, 0, 940]);
  s.jolt(1.86, 0.98).jolt(3.18, 0.76).jolt(4.17, 0.78).cam([-8, 29, 233], [64, 18, 101], [0, -14, -144], [-32, 0, -282], 52);
}

/** Pieces keep their forward momentum after the hull is torn open. */
function fragments(s: FilmSet, origin: V3, at: number, radius: number, drift: V3, gravity = 0): void {
  const d = dice(34 + radius);
  for (let i = 0; i < 52; i++) {
    const a = 2 * PI * d(),
      up = d() * 2 - 1,
      speed = radius * (0.36 + d() * 1.24);
    const x = cos(a) * speed,
      z = sin(a) * speed,
      y = speed * (gravity ? 0.2 + d() : up);
    const panel = s.make(
      `shard:${i % 5}`,
      (k) => {
        k.slab(
          [
            [-6, -1],
            [-3, 2],
            [1, 2.4],
            [6, -0.6],
            [2, -2],
          ],
          2.8,
          ['#6d5265', '#633846', '#413445', '#dec38c', '#ad6651'][i % 5]!,
          { bevel: 0.3 },
        );
        if (i % 5 < 2) k.box(7, 0.46, 3, '#ffa05c', { at: [0, 0.25, 0], glow: 1.7 });
      },
      0,
      0,
      0,
      0,
      radius * (0.002 + 0.013 * d() ** 2),
    );
    s.tick(({ t }) => {
      const u = t - at;
      panel.visible = u > 0;
      if (u < 0) return;
      panel.position.set(origin[0] + (x + drift[0]) * u, origin[1] + (y + drift[1]) * u - gravity * u * u, origin[2] + (z + drift[2]) * u);
      panel.rotation.set(a + u * up * 4, 2.1 * u, i + u * 1.5);
      if (gravity && panel.position.y < 0) panel.visible = false;
    });
  }
}

export function breach(s: FilmSet): void {
  saturn(dusk(s), { x: 0.27, y: 0.18, r: 0.36, tilt: -0.12, open: 0.07 });
  host(
    s,
    [
      { rate: 'heavy', n: 9, box: [3600, 760, 940], at: [140, 230, -2420], s: 2.3, turn: 3.4 },
      { rate: 'wing', n: 19, box: [1360, 460, 840], at: [-330, 0, -920], s: 1.4 },
    ],
    { fire: 0.3 },
  );
  ice(s, 130, [4000, 140, 2400], [0, -245, -1200], 5, { seed: 12, big: 0, run: [-73, 0, 14] });
  const target = s.craft(VESSELS.destroyer!(), -32, 2, 0, PI + 0.43, 2.05, { thrust: 0.25 });
  const consort = s.craft(VESSELS.destroyer!(), 560, 75, -560, PI + 0.33, 1.96);
  s.beam([-1380, -72, 580], [15, 0, 8], COLD, 26, 0, 0.32);
  s.blast(-15, 0, 27, 95, 0.18).blast(85, 22, 63, 76, 0.62).blast(-123, -18, 42, 98, 0.81).blast(30, 0, 49, 128, 1.12);
  fragments(s, [0, 0, 40], 0.46, 123, [-14, -8, 9]);
  s.tick(({ t }) => {
    target.visible = t < 1.28;
    target.rotation.x = 0.2 * t ** 2;
    target.position.y = -35 * t * t;
    consort.position.x = 560 - 28 * t;
    consort.position.y = 75 + 28 * t;
    consort.rotation.z = -0.32 * ease((t - 1) / 1.8);
  });
  for (let i = 0; i < 4; i++) {
    const g = s.craft(wing(i ? '#7d96bd' : '#eab03f'), 0, 0, 0, 0.47, 1.34);
    s.tick(({ t }) => {
      const u = t - 3.35 - i * 0.36;
      g.position.set(640 * u, -14 + 40 * (i % 3) + u * 35, -160 - 350 * u + i * 100);
      g.rotation.x = sin(t * 1.8 + i) * 0.55;
    });
  }
  s.roll = -0.095;
  s.jolt(0.2, 1.22).jolt(1.16, 1.17).cam([148, 75, 595], [-164, 95, 477], [0, -6, 0], [86, 30, -490], 46);
}

/** Pull up over Magpie's port quarter and leave her on the player's heading. */
export function chargeLine(s: FilmSet): void {
  saturn(dusk(s, 1450), { x: 0.68, y: 0.18, r: 0.43, tilt: 0.18, open: 0.14 });
  host(
    s,
    [
      { rate: 'raider', n: 15, box: [1950, 560, 4200], at: [2380, 220, -2100], s: 1.85, turn: 3.6 },
      { rate: 'cruiser', n: 11, box: [2100, 880, 1660], at: [-640, 70, -2070], s: 1.8 },
    ],
    { fire: 0.35 },
  );
  ice(s, 195, [7700, 270, 3800], [2000, -245, -1080], 7, { seed: 71, big: 0, run: [-455, 0, 0], keep: (_x, _y, z) => z < 0 });
  const mag = magpie();
  const ship = s.craft(mag, 0, 0, 0, 0.08, 1.95, (b) => ({ thrust: 0.6 + ease(b.k * 2), aim: -0.29 * sin(b.k * PI) }));
  s.tick(({ t, k }) => {
    ship.position.x = -106 + 224 * ease(k);
    ship.rotation.x = 0.21 * sin(t * 0.94);
    s.roll = -0.1 * (1 - k);
  });
  for (const i of [-1, 1]) {
    const ally = s.craft(earthship('escort'), -38, i * 149, -860 + i * 176, 0.21, 1.6);
    const fighter = i>0 ? s.craft(wing('#91adca'), 0, 0, 0, .4, 1.2) : null;
    s.tick(({ t }) => {
      ally.position.x = i * 268 + 86 * t;
      if (!fighter) return;
      fighter.position.set((t - 4.16 - 0.32 * i) * 760, 119 + 37 * i, 150 - (t - 4.6) * 300);
      fighter.rotation.x = sin(t * 2 + i);
    });
  }
  // Watch the orange rescue escort cross the bow. Cut on the hit into
  // the moving frame of its pressure cell, before the wake obscures it.
  const kite = interceptor();
  const shipmate = s.add(kite.root, 0, 0, 0, .41, 1.32);
  s.tick(({ t }) => {
    const u=t-4.3;
    shipmate.position.set(211+u*697,116-66*u,180-315*u);
    shipmate.rotation.set(.11,.414,-.08,'YZX');
    shipmate.rotateX(.13+.62*sin(2.47*u));
    kite.set(t,1.19);
  });
  s.volley(mag, [1920, 110, -875], COLD, 8, 2.65);
  s.beam([1770, 294, -715], [211, 116, 180], HOT, 9, 3.91, 0.24).blast(211, 116, 180, 130, 4.3);
  s.drift(145, [2000, 700, 1350], 4, '#ffdfb0', [-610, 0, 0])
    .jolt(2.67, 0.4)
    .jolt(4.32, 0.9)
    .cam([-549, -48, 333], [12, 539, 668], [-42, 8, -40], [197, 20, -54], 40);
}

/** The camera brakes with the ejection seat. The interceptor keeps its
 * forward momentum, rolling as the starboard engine vents behind it. */
export function eject(s: FilmSet): void {
  saturn(dusk(s,560,[.36,.72,.65]),{x:.79,y:.2,r:.51,tilt:.13,open:.16,dim:.78});
  host(s,[{rate:'cruiser',n:6,at:[-660,16,-1780],box:[1380,400,600],turn:.29,s:1.26},
    {rate:'raider',n:5,at:[720,153,-2100],box:[1200,490,700],turn:3.41,s:1.43}],{fire:.12});
  ice(s,93,[1400,170,1200],[80,-115,-640],5,{seed:74,big:0,run:[-169,3,-12]});
  const kite=interceptor(false,true);
  const hulk=s.add(kite.root);
  const cell=s.make('petrel',capsule,0,0,0,0,.224);
  const mag=s.craft(magpie(),-426,112,-440,.18,.88,{thrust:.81});
  const signal=s.flare('#80f9ff',49,0,40.5,0,cell);
  const fire=s.flare('#ffa348',93,-19,4,12,hulk);
  const burn=s.flare('#ff7747',157,-21,2,15,hulk);
  const flare=s.flare('#fff2ad',123,-24,3,15,hulk);
  fragments(s,[-17,3,15],.027,57,[6,-12,-28]);
  s.blast(-16,-3,-1,24,.24).blast(31,-31,-49,42,.82);
  s.beam([470,180,-380],[-423,-127,-215],HOT,3,.87,.17)
    .beam([-487,86,-240],[391,118,-516],COLD,2,1.38,.23);
  s.tick(({ t,k })=>{
    const up=ease(t/.51);
    const drift=ease((t-.21)/1.86);
    mag.position.x=-375+132*t;
    mag.position.y=54+8*t;
    hulk.position.set(-8+55*t,-8-28*t,-7-51*t);
    hulk.rotation.set(.13,.29,-.05-t*.62,'YZX');
    hulk.rotateX(.2+t*1.36);
    kite.set(t,.96*(1-ease(t/.36)));
    fire(.43+.37*sin(35*t));
    burn(.41+.25*sin(46*t));
    flare(1-ease(t/.52));
    cell.position.set(1.05-3.7*t,4+10.95*up+3.5*t,8.1*up+2.5*t);
    cell.rotation.set(-.53*up,-.33-1.23*drift,-.31+.97*drift,'YZX');
    const ping=Math.max(0,1-Math.abs(((t+.138)% .43)-.205)/.146);
    signal(t>.6 ? ping : 0);
    s.roll=-.11*(1-k);
  });
  s.drift(84,[243,178,188],.53,'#ffcb89',[-26,-6,1])
    .jolt(.032,.76).jolt(.278,.43).cam([47,22,93],[.5,33,70],[-4,5,0],[-16.4,25.6,10.1],31);
}

export function intercept(s: FilmSet): void {
  saturn(dusk(s, 740, [-0.52, 0.52, 0.84]), { x: 0.21, y: 0.09, r: 0.65, tilt: 0.23, open: 0.12 });
  ice(s, 410, [4300, 68, 2140], [360, 202, -875], 6, { seed: 61, big: 0.002, run: [-60, -3, 0] });
  ice(s, 32, [3200, 510, 540], [520, 10, -720], 5, { seed: 36, big: 0, run: [-125, 0, 0] });
  host(s, [{ rate: 'dart', n: 12, box: [1450, 410, 560], at: [960, 0, -1770], turn: PI + 0.54 }], { fire: 0.15 });
  const hit = 3.76;
  const white = s.craft(courier(), 0, 0, 0, -0.24, 1.4, (b) => ({ thrust: b.t < hit ? 1.2 : 0 }));
  const attacker = s.craft(VESSELS.fighter!(), 0, 0, 0, PI + 0.28, 1.36);
  const gun = marks(attacker, 'gun')[0]!;
  const aim = new THREE.Quaternion(),
    ahead = new THREE.Vector3(1, 0, 0);
  const direction = new THREE.Vector3();
  const pod = s.make('lys:pod', capsuleShell, 0, 0, 0, 0, 0.55);
  const thruster = new Plume(206, 26, '#8fffe2');
  thruster.root.position.x = -38;
  pod.add(thruster.root);
  const spot = glowSprite('#8bffef', 109, 1.4);
  pod.add(spot);
  const trace = s.flare('#acfff8', 176, 275, -65, 125);
  const opening = passage(s,[275,-65,125],[-275,18,-107],96);
  s.tick(({ t }) => {
    const u = t - hit;
    const m = max(0, u);
    white.visible = t < hit + 1.07;
    white.position.set(77 * u - 20 * m * m, 5 - 13 * u - 46 * m * m, u * 16);
    white.rotation.set(-0.58 + t * 0.25 + m * m, -0.24, -0.16 - m * 0.48);
    attacker.position.set(1330 - 290 * t, 212 - t * 43, -554 + t * 66);
    // Its first burst passes under the courier. The fighter corrects for her
    // speed before the second burst, then banks out of the debris field.
    const miss = 1 - ease((t - 3.22) / 0.31);
    direction.copy(white.position);
    direction.x -= 161 * miss;
    direction.y += 8 - 78 * miss;
    aim.setFromUnitVectors(ahead, direction.sub(attacker.position).normalize());
    attacker.rotation.set(0, PI + 0.28, 0);
    attacker.quaternion.slerp(aim, ease((t - 1.98) / 1.1) * (1 - ease((t - 3.81) / 1.13)));
    attacker.rotateX(-0.52 * sin(t));
    pod.visible = u > 0.03 && u < 5.02;
    const fly = m / 3.48;
    pod.position.set(275 * fly, -65 * fly - 15 * sin(fly * PI), 18 + 107 * fly);
    pod.rotation.set(t * 2, -0.38, -0.5 + 0.44 * fly);
    thruster.set(0.66 + fly * 0.4, t);
    trace(.68*Math.exp(-(((u - 3.47) / 0.16) ** 2)));
    const charge = ease((t - 6.12) / 1.02);
    opening(t,charge*(1+.054*sin(t*6)*Math.exp(-Math.max(0,t-7.3)*1.9)));
    if (t>5.82) {
      const slide=ease((t-5.82)/3.52);
      const eye:V3=[-45+19*slide,-7-19*slide,304-148*slide];
      const centre:V3=[268,-56-8*slide,99+26*slide];
      s.cam(eye,eye,centre,centre,46);
    } else s.cam([-110,54,466],[206,4,431],[-182,21,-14],[132,-22,18],39);
  });
  s.fire(gun, 868, HOT, 4, 3.11, 0.13).fire(gun, white.position, HOT, 8, 3.52, 0.19);
  s.blast(-28, 4, 16, 68, hit)
    .blast(-4, 15, 20, 48, hit + 0.27)
    .blast(39, -31, 27, 108, hit + 0.66);
  fragments(s, [-26, 6, 18], hit + 0.15, 68, [34, -12, -15]);
  s.drift(125, [1540, 690, 640], 3, '#e3eaff', [-184, 0, -14])
    .jolt(hit, 1.08)
    .jolt(hit + 0.64, 0.66).jolt(7.25,.28);
}

/** The same opening seen from beyond Magpie. First the bridge crew identify
 * the other end, then the survivor races through before it collapses. */
export function crossing(s:FilmSet, flight:boolean) {
  saturn(dusk(s, 1100, [.45,.51,.72]), { x:.037, y:-.06, r:.63, tilt:.12, open:.14 });
  const at:V3=[147,25,-136];
  const direction=new THREE.Vector3(.81,.039,-.585).normalize();
  const open=passage(s,at,direction.clone().negate().toArray(),161);
  const ship=s.craft(magpie(),0,0,0,0,1.32,({t})=>({
    thrust:flight?1.24:.6, power:.31, loom:flight?.5+.5*ease(t/.53):.5,
  }));
  ship.name='Magpie on approach';
  if (flight) crossBoundary(ship,at,direction);
  const flare=s.flare('#87ffee',235,...at);
  const flash = new THREE.PointLight('#92ffe9',0,416,1);
  s.add(flash,...at);
  s.tick(({t})=>{
    const distance=flight ? 403 - 158*t - 31*t*t : 556 - 31*t;
    const closing=flight?ease(t/2.78):0;
    const iris=flight?1-ease((t-2.06)/1.03):1;
    open(t+8.94, (1-.36*closing+.026*sin(5.11*t))*iris,closing);
    ship.position.set(...at).addScaledVector(direction,-distance);
    ship.rotation.set(-.09+.08*sin(t*2),Math.atan2(-direction.z,direction.x),.041,'YZX');
    ship.visible=distance > -242;
    flash.intensity=iris*(44 + 245*Math.exp(-((distance/132)**2)));
    flare(flight?.81*Math.exp(-(((t-2.82)/.13)**2)):0);
  });
  ice(s,72,[2650,93,860],[200,183,-983],3.2,{seed:11,big:0,run:[-35,0,0]});
  s.drift(127,[2010,680,1040],1.8,'#d8dfff',[-81,7,8]);
  if (flight) s.jolt(2.82,.43).cam([-150,66,524],[15,68,354],[20,26,-25],[116,25,-90],42);
  else s.cam([-306,162,694],[-212,66,608],[-64,34,36],[-15,27,0],37);
}

/** Ionised air tears off the blunt end of the capsule. The trails stay where it passed. */
function meteor(s: FilmSet, at: (t: number) => V3, end: number, size: number): void {
  const body = s.make('lys:pod', capsuleShell, 0, 0, 0, 0, size / 46);
  const d = dice(102);
  const glow = glowSprite('#ff904a', 172, 1.6);
  glow.position.x = 26;
  body.add(glow);
  const tail = Array.from({ length: 38 }, (_, i) => {
    const f = s.add(drawn('fire', i * 5, i < 6 ? '#fff6b0' : '#ff9852'));
    const ember = s.glow('#ffe4aa', (0.1 + d() * 0.25) * size, 1.7, 0, 0, 0);
    return { f, ember, y: d() - 0.5, z: d() - 0.5 };
  });
  s.tick(({ t }) => {
    const [x, y, z] = at(t);
    const [nx, ny, nz] = at(t + 0.01);
    body.visible = t < end;
    body.position.set(x, y, z);
    body.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(nx - x, ny - y, nz - z).normalize());
    body.rotateX(t * 6);
    tail.forEach(({ f, ember, y, z }, i) => {
      const u = (i + ((t * 13) % 1)) / tail.length;
      const age = u * 0.95;
      const [tx, ty, tz] = at(t - age);
      f.visible = ember.visible = t - age < end && t < end + 0.35;
      f.position.set(tx, ty + size * y * u, tz + size * z * u);
      f.material.uniforms.uK!.value = min(0.98, 0.04 + u);
      f.material.uniforms.uSize!.value = size * (1.24 - u + 0.12 * sin(t * 22 + i));
      ember.position.set(tx, ty + size * y * u * 4, tz + size * z * u * 4);
    });
  });
}

export function entry(s: FilmSet): void {
  s.light('#fff3c9', 2.1, '#df7658', '#451627', 1.1, [0.7, 0.5, 0.4], { rim: '#ff9254', shade: '#290f37' });
  world(cosmos(s), 'mars', { x: 0.92, y: 2.18, r: 1.76, tilt: -0.16, light: -1.79, full: -0.22 });
  const exit=passage(s,[-562,164,-196],[.84,-.13,.73],112,true);
  s.tick(({t})=>exit(t+7.24,1+.023*cos(t*4)));
  meteor(s, (t) => [-562 + 275 * t + 20 * t * t, 164 - 53 * t - 23 * t * t, -196 + 75 * t], 4.5, 29);
  s.drift(60, [1500, 640, 560], 2.4, '#ffd8a7', [-500, 85, 0]).cam([-244, 58, 525], [210, -43, 388], [-270, 65, -85], [151, -41, 8], 46);
  s.roll = -0.12;
}

/** One stretch of Valles Marineris, both at impact and when the crew reaches it. */
export function crashSite(s: FilmSet, reverse = false) {
  s.light('#ffe3ae', 2.25, '#ffb680', '#803249', 1.08, [0.68, 0.33, 0.38], { rim: '#ffb76d', shade: '#411329', warm: '#ffcf92', reach: 1100 });
  melas(s, reverse);
  s.scene.fog = new THREE.FogExp2('#dd6945', 0.00076);
  const stone = new Skin();
  striate(stone.solid, 147, 0.9);
  s.add(
    part(stone, 'melas', (k) => {
      const sample = dice(27);
      for (let i = 0; i < 162; i++) {
        const x = sample() * 1030 - 515,
          z = sample() * 1160 - 802,
          r = 3 + sample() ** 4 * 38;
        if (Math.hypot(x, z) < 145) continue;
        for (let j = 0; j < 5; j++) {
          const a = x + (sample() - 0.5) * r * 1.9,
            b = z + (sample() - 0.5) * r * 0.72;
          const size = j ? r * (0.09 + 0.42 * sample()) : r;
          k.add(chipped(i % 13), j % 2 ? '#592133' : '#632024', {
            at: [a, dryWash(a, b) - size * 0.067, b],
            s: [size * 1.35, size * (0.47 + sample() * 0.21), size * 0.89],
            rot: [sample() * 0.29, sample() * 6, 0.08 - sample() * 0.19],
          });
        }
      }
    }),
  );
  const crater = s.make('burnt-regolith', ejecta);
  const bed = impactBasin();
  crater.add(bed);
  s.own(bed.geometry);
  const pod = s.make('lys:pod', capsuleShell, 8, 13, 4, 0.26, 0.94);
  pod.rotation.z = -0.41;
  const beacon = s.glow('#61ffff', 28, 0.39, -2, 19, 26, 0.22);
  return { crater, pod, beacon };
}

/** The shock front outruns the debris and a low wall of dust rolls down the valley. */
export function impact(s: FilmSet): void {
  const hit = 1.34;
  const d = dice(27);
  const { crater, pod, beacon } = crashSite(s);
  meteor(s, (t) => [(t - hit) * 438, (hit - t) * 271 + 9, (hit - t) * 44], hit, 19);
  for (let i = 0; i < 8; i++) {
    const wisp = s.add(drawn('cloud', i * 3.4, '#c18062'));
    const life = 1.84 + d() * 0.56,
      x = d() * 64 - 25;
    s.tick(({ t }) => {
      const u = (t - hit - i * 0.136) / life;
      wisp.visible = u > 0 && u < 1;
      wisp.position.set(x + 21 * u + 9 * sin(u * 3 + i), 12 + u * 69, -9 - u * 17);
      wisp.material.uniforms.uK!.value = 0.55 + 0.44 * max(0, u);
      wisp.material.uniforms.uSize!.value = 17 + u * 56;
    });
  }
  s.tick(({ t }) => {
    crater.visible = pod.visible = beacon.visible = t >= hit;
    crater.scale.setScalar(max(0.001, ease((t - hit) / 0.39)));
  });
  for (let i = 0; i < 46; i++) {
    const m = s.add(drawn('cloud', d() * 90, i % 3 ? '#f5a569' : '#bd5436'));
    const a = d() * 2 * PI,
      speed = 126 + 105 * d(),
      high = i % 4 === 0,
      phase = d() * 0.32;
    s.tick(({ t }) => {
      const u = t - hit - phase;
      m.visible = u > 0 && u < 3.3;
      if (!m.visible) return;
      const r = speed * Math.sqrt(u) * (high ? 0.46 : 1.5);
      m.position.set(cos(a) * r, high ? 128 * u : 18 + 9 * u, min(196, sin(a) * r) - (high ? 180 : 0));
      if (!high && sin(a) > 0.2 && u > 0.9) m.visible = false;
      m.material.uniforms.uK!.value = min(1, u / (!high && sin(a) > 0.2 ? 0.9 : 3.3));
      m.material.uniforms.uSize!.value = 40 + (high ? 175 : 124) * ease(u * 1.1);
    });
  }
  fragments(s, [0, 3, 0], hit, 156, [26, 30, 0], 89);
  s.blast(0, 12, 0, 185, hit).blast(-34, 67, 12, 101, hit + 0.21);
  s.jolt(hit, 1.4)
    .jolt(hit + 0.32, 0.73)
    .drift(82, [940, 360, 900], 2.6, '#ffc883', [96, -10, 0], 100)
    .cam([-114, 95, 640], [53, 98, 295], [-82, 130, 0], [0, 16, 0], 46);
}

/** Reverse angle off the crashed courier. The two cameras share one action clock. */
export function contact(s: FilmSet, close: boolean): void {
  crashSite(s);
  const offset = close ? 3.74 : 0;
  const d = dice(526);
  const pulse = s.add(new THREE.PointLight('#78efff', 185, 82), 0, 35, 20);
  s.tick(({t}) => pulse.intensity = 135 + 95 * sin((t+offset) * 4));
  s.drift(186, [1100, 370, 970], 2.45, '#ffbf70', [104, -12, -3], 141);
  // In the same two positions as the encounter, relative to the capsule.
  for (const side of [-1, 1]) {
    const x = side * 170, z = 60;
    const at = side < 0 ? 1.64 : 3.76;
    const soldier = enemyBody('warden');
    const group = s.add(new THREE.Group(), x, 0, z);
    group.name = 'Crater guard';
    group.add(soldier.root);
    const floor = dryWash(x, z);
    s.tick(({t}, dt) => {
      const age = t + offset - at;
      const before = max(0, -age);
      const draw = side < 0 ? 5.7 : 6.82;
      const k = age < .14 ? .13 + .13 * ease((age+.32)/.46) :
        .26 + .405 * ease((age-.14)/1.15) + .335 * THREE.MathUtils.smoothstep(t+offset,draw-.31,draw+.67);
      group.visible = before < 1.2;
      group.position.set(x + side * 83 * before, floor + 312 * before + 210 * before * before, z - before * 218);
      group.rotation.y = -PI/2 - side * (.67 - .43 * ease((age+.25)/1.21));
      soldier.pose(t+offset+side, dt, {act:'rest', pose:'challenge', k, speed:0, aim:0});
    });
    // Clay strikes the ground ahead of the windblown dust.
    for(let i=0;i<21;i++){
      const a=i*2.4, life=.63+d()*.7, radius=36+94*d(), height=6+72*d();
      const clod=s.make('crater chip '+(i%3),k=>k.add(chipped(i%3),'#75342a'), x,0,z);
      clod.scale.setScalar(1.2+d()*3.6);
      s.tick(({t})=>{
        const u=(t+offset-at)/life;
        clod.visible=u>0&&u<1;
        if(!clod.visible)return;
        clod.position.set(x+(18+radius*u)*cos(a),floor+4*height*u*(1-u),z+(18+radius*u)*sin(a));
        clod.rotation.set(u*8,a+u*6,0);
      });
    }
    for (let i=0;i<19;i++){
      const a=i*2.4, life=1.1+d()*.88, radius=94+d()*96, phase=d()*.13;
      const dust=s.add(drawn('cloud', d()*83, i%2 ? '#e8a775' : '#c06e50'));
      s.tick(({t})=>{
        const u=(t+offset-at-phase)/life;
        dust.visible=u>0 && u<1;
        if(!dust.visible)return;
        const r=radius*Math.sqrt(u);
        dust.position.set(x+r*cos(a)+u*48,floor+6+u*(23+19*cos(a)),z+r*sin(a));
        dust.material.uniforms.uK!.value=u;
        dust.material.uniforms.uSize!.value=18+ease(u)*77;
      });
    }
    if(at>=offset)s.jolt(at-offset,.59);
  }
  if(close) {
    s.roll=-.037;
    s.cam([-332,53,430],[-198,99,288],[-54,96,66],[-146,136,66],39);
  } else {
    s.cam([77,66,182],[64,148,575],[2,23,0],[-28,95,68],39);
  }
}

/** Follow the returning shuttle between the drydock approach lights. */
export function approach(s: FilmSet): void {
  s.light('#ffd6b6', 1.5, '#95bcff', '#454789', 1.2, [0.54, 0.28, 0.7], { rim: '#bfdcff', shade: '#1a2358' });
  iceCoast(s, 'dusk');
  sheet(s, icefield(), 5000, 5000, [0, -42, -900], [-PI / 2, 0, 0], { lit: true, repeat: [7, 7] });
  s.scene.fog = new THREE.FogExp2('#ac9fbd', 0.00084);
  city(s, { x: [-900, 900], z: [-1750, -340], y: -42, n: 34, seed: 51, lit: 1.2, gap: 384, k: 0.64 });
  const d = dice(241);
  // Floodlit landing strip, snow caught against the retaining walls, and a
  // sequence of paired markers which lead the shuttle down to the lock.
  const markers: { p: V3; r: V3 }[] = [];
  s.make('drydock:approach', (k) => {
    k.box(218, 6, 2010, '#475375', { at: [0, -43, -602], r: 0 });
    for (let i = 0; i < 34; i++) {
      const z = 308 - i * 53;
      k.box(216, 1, 1, '#293555', { at: [0, -39.9, z], r: 0, bare: true });
      k.box(3, 1, 23, '#c6d7de', { at: [0, -39.7, z - 18], r: 0, bare: true });
    }
    for (const side of [-1, 1]) {
      k.box(5, 1.5, 1930, '#e3a048', { at: [side * 81, -39.8, -609], r: 0 });
      k.box(8, 14, 1930, '#303959', { at: [side * 109, -37, -609], r: 0 });
      k.box(13, 3, 1930, '#c7dcef', { at: [side * 109, -30, -609], r: 0 });
      for (let i = 0; i < 16; i++) {
        const z = 219 - 102 * i;
        markers.push({ p: [side * 137, -42, z], r: [0, side > 0 ? 0 : PI, 0] });
        k.ball(18 + d() * 26, 5 + d() * 16, 45 + d() * 30, '#cbdef1', { at: [side * 144, -42, z + 8], n: 9, bare: true });
        const x = (243 + 72 * d()) * side;
        const h = 52 + 93 * d();
        // Stepped quays and warehouse doors, with long icicles under their sills.
        k.box(124, h, 90, '#42547c', { at: [x, h / 2 - 43, z], r: 0 });
        k.box(133, 6, 98, '#d9ebff', { at: [x, h - 42, z], r: 0 });
        k.box(129, 17, 92, '#263659', { at: [x, h - 62, z], r: 0 });
        if (i % 3) k.box(88, 19, 70, '#637493', { at: [x, h - 34, z], r: 0 });
        for (let j = 0; j < 8; j++) {
          k.box(1, 4, 6, j % 3 ? '#ffce85' : '#8adfff', { at: [x - 64.6 * side, h - 60, z + j * 11 - 37], r: 0, glow: 1.66 });
          k.tube(0.1, 3.2, d() * 32 + 12, '#bdd7ef', { at: [x - 65 * side, h - 51, z + j * 12 - 36], n: 5, bare: true });
        }
      }
    }
  });
  many(
    s,
    'drydock:lights',
    (k) => {
      k.box(17, 39, 22, '#344463', { at: [0, 17, 0], r: 1.5 });
      k.box(18, 6, 23, '#dd8e48', { at: [0, 34, 0], r: 0 });
      for (const z of [-7, 7]) k.limb([0, 34, z], [0, 94, z], 2.5, 1.6, '#566589', { n: 6 });
      for (let i = 0; i < 4; i++) k.box(2, 2, 22, '#324160', { at: [0, 43 + 14 * i, 0], rot: [i % 2 ? 0.78 : -0.78, 0, 0], r: 0 });
      k.box(21, 5, 26, '#252d49', { at: [-4, 95, 0], r: 1 });
      k.box(24, 2, 27, '#bed2e4', { at: [-4, 98, 0], r: 0.8 });
      k.tube(3, 2, 6, '#ff5e3b', { at: [0, 102, 0], n: 10, glow: 2.1 });
      k.box(5, 3.1, 14, '#fff3bf', { at: [-12, 95, 0], r: 0, glow: 1.56 });
      k.box(19, 3, 22, '#1c3047', { at: [-44, 3, 0], r: 0 });
      k.box(11, 2, 16, '#8be9ff', { at: [-44, 5, 0], r: 0, glow: 1.7 });
    },
    markers,
  );
  // A numbered service lock set into the ice. The hull itself is still hidden below.
  const lock = -1090;
  s.make(
    'drydock:lock',
    (k) => {
      k.box(600, 255, 97, '#425372', { at: [0, 76, -56], r: 6 });
      k.box(606, 12, 108, '#c6d9ee', { at: [0, 205, -56], r: 2 });
      k.box(339, 36, 48, '#21314d', { at: [0, 143, 0], r: 4 });
      k.box(327, 19, 3, '#ffb879', { at: [0, 143, 24], glow: 1.38, r: 0 });
      for (let i = -9; i <= 9; i++) k.box(5, 23, 6, '#253458', { at: [i * 17, 143, 25], r: 0 });
      for (const side of [-1, 1]) {
        k.box(62, 231, 94, '#394567', { at: [side * 140, 70, 1], r: 4 });
        k.box(25, 112, 72, '#172946', { at: [side * 107, 16, 0], r: 0 });
        k.box(5, 114, 4, COLD, { at: [side * 114, 16, 49], glow: 1.9, r: 0 });
        for (const y of [3, 21, 39, 57, 75]) {
          k.box(24, 9, 3, '#d88f40', { at: [side * 143, y, 49], rot: [0, 0, -side * 0.53], r: 0 });
        }
        k.box(64, 6, 99, '#d4dfea', { at: [side * 140, 185, 1], r: 0 });
      }
    },
    0,
    0,
    lock,
  );
  sheet(s, bulkhead('#253454', 21, { rows: 6 }), 218, 131, [0, 24, lock + 5], [0, 0, 0], { lit: true });
  sheet(
    s,
    paint('drydock:sign', 1024, 176, (c, w, h) => {
      c.fillStyle = '#122544';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffe2ab';
      c.textAlign = 'center';
      c.font = '700 97px monospace';
      c.fillText('ORIHIME   07', w / 2, 118);
    }),
    218,
    38,
    [0, 105, lock + 9],
  );
  for (const side of [-1, 1]) s.glow('#ffc475', 146, 0.41, side * 105, 144, lock + 61);
  haze(s, '#c5daff', 0.18, [
    [-330, -18, -680, 820, 160],
    [140, 5, -880, 680, 90],
  ]);
  const wings = s.craft(shuttle(), 0, 0, 0, PI / 2, 1.65, ({ t }) => ({ thrust: 0.74 * (1 - ease(t / 6.8)), limp: t >= 6.84 }));
  const shadow = sheet(
    s,
    paint('drydock:shadow', 96, 96, (c) => {
      const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
      g.addColorStop(0, '#0c162e');
      g.addColorStop(1, '#0c162e00');
      c.fillStyle = g;
      c.fillRect(0, 0, 96, 96);
    }),
    168,
    130,
    [0, -38.4, 0],
    [-PI / 2, 0, 0],
    { opacity: 0.7 },
  );
  s.tick(({ t, k }) => {
    // Decelerate on the same curve as the tracking camera.
    const u = 1 - (1 - k) ** 1.7;
    const land = ease(t / 6.86);
    wings.position.set((-35 + sin(t * 1.1) * 23) * (1 - land), 115 - land * 123.35, 111 - 785 * u);
    wings.rotation.x = 0.15 * cos(t) * (1 - land);
    shadow.position.set(wings.position.x, -38.4, wings.position.z + 20);
    (shadow.material as THREE.Material).opacity = 0.12 + land * 0.72;
  });
  s.drift(330, [1100, 560, 1220], 2.7, '#ffffff', [35, -59, 86], 170)
    .jolt(6.86, 0.32)
    .cam([98, 86, 382], [-36, 28, -366], [-40, 144, 0], [4, 9, -657], 39);
}
