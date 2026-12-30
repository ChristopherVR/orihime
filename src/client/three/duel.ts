import * as THREE from 'three';
import type { Player } from '../../sim/types.ts';
import { CRATER_CUTS } from '../../story/scenes.ts';
import { slotColor } from '../colors.ts';
import { enemyBody, type BodyState } from './beasts.ts';
import { drawn } from './cel.ts';
import { dryWash } from './horizon.ts';
import { crashSite } from './rendezvous.ts';
import { strider } from './rides.ts';
import type { FilmSet } from './stages.ts';
import { dice, marks } from './toon.ts';

const { sin, cos, PI, max, min } = Math;
const { smoothstep, clamp } = THREE.MathUtils;

type Cut = keyof typeof CRATER_CUTS;

const up = new THREE.Vector3(0, 1, 0);
function tracer(s: FilmSet) {
  const body = s.make('strider tracer', (k) => {
    k.tube(1.64, 1.15, 1, '#bfe8ff', { bare: true, glow: 3.4, n: 6 });
  });
  const halo = s.glow('#53aaff', 23, 1.6, 0, 0, 0);
  const delta = new THREE.Vector3();
  let origin: THREE.Vector3 | undefined;
  return (muzzle: THREE.Vector3, end: THREE.Vector3, u: number) => {
    // Once clear of the barrel a round cannot follow the arm to its next aim point.
    if (u < 0) origin = undefined;
    else if (u <= 1 && (!origin || u * muzzle.distanceTo(end) < 42)) (origin ??= muzzle.clone()).copy(muzzle);
    halo.visible = body.visible = u > 0 && u <= 1;
    if (!body.visible || !origin) return;
    delta.subVectors(end, origin);
    const length = delta.length();
    const tail = max(0, u - 42 / length);
    body.position.lerpVectors(origin, end, (tail + u) * 0.5);
    halo.position.lerpVectors(origin, end, u);
    body.scale.y = (u - tail) * length;
    body.quaternion.setFromUnitVectors(up, delta.normalize());
  };
}

function crossfire(s: FilmSet, start: number, bores: THREE.Object3D[], blade: THREE.Object3D) {
  // Aim through each lower bore. The shoulder pivots 35 units above its centreline.
  const rounds = [
    { launch: 10.71, hit: 10.93, x: -126, z: 466 },
    { launch: 10.87, hit: 11.13, x: -143, z: 397 },
    { launch: 11.02, hit: 11.33, x: -166, z: 303 },
    { launch: 11.19, hit: 11.56, x: -182, z: 217 },
    { launch: 11.72, hit: 12.12, x: -170, z: 60 },
  ].map(({ launch, hit, x, z }, i) => {
    const last = i === 4;
    const target = new THREE.Vector3(x, dryWash(x, z) + 4, z);
    if (!last && start < hit) {
      s.blast(x, target.y, z, 27, hit - start);
      dust(s, x, z, hit - start, 31);
      s.jolt(launch - start, 0.21);
    }
    return { launch, hit, target, draw: tracer(s) };
  });
  const contact = rounds.at(-1)!.target;
  s.tick(() => blade.getWorldPosition(contact));
  bores.forEach((port, i) => {
    const arm = port.parent!,
      body = arm.parent!;
    const muzzle = s.flare('#9bdeff', 38, 0, 0, 0, port);
    const shots = rounds.filter((_, j) => j % 2 === i);
    const aim = new THREE.Vector3(),
      origin = new THREE.Vector3();
    s.tick(({ t }) => {
      const now = start + t;
      const training = shots.find((q) => now < q.launch + 0.1) ?? shots.at(-1)!;
      const elapsed = now - (shots.findLast((q) => q.launch <= now)?.launch ?? -2);
      arm.position.x = -7 * max(0, 1 - elapsed / 0.132) ** 2;
      body.worldToLocal(aim.copy(training.target)).sub(arm.position);
      const pitch = Math.atan2(aim.y, Math.hypot(aim.x, aim.z)) - Math.asin(port.position.y / aim.length());
      arm.rotation.set(0, Math.atan2(-aim.z, aim.x), pitch, 'YXZ');
      muzzle(max(0, 1 - elapsed / 0.105));
      port.getWorldPosition(origin);
      for (const q of shots) q.draw(origin, q.target, (now - q.launch) / (q.hit - q.launch));
    });
  });
  // A graze on the glowing edge sends the final shell up and away from the capsule.
  const flash = s.flare('#ffe28a', 78, 0, 0, 0, blade);
  const bounce = tracer(s),
    high = new THREE.Vector3();
  s.tick(({ t }) => {
    const age = start + t - 12.12;
    flash(age < 0 ? 0 : max(0, 1 - age / 0.22));
    high.copy(contact).add(new THREE.Vector3(356, 398, 181));
    bounce(contact, high, age / 0.29);
  });
  const random = dice(873);
  for (let i = 0; i < 26; i++) {
    const spark = s.glow(i % 2 ? '#ff9124' : '#ffe5ac', 6 + random() * 10, 2, 0, 0, 0);
    const v = new THREE.Vector3(random() * 544 - 224, random() * 353 - 123, random() * 328);
    const life = 0.16 + random() * 0.42;
    s.tick(({ t }) => {
      const age = start + t - 12.12;
      spark.visible = age >= 0 && age < life;
      if (!spark.visible) return;
      spark.position.copy(contact).addScaledVector(v, age);
      spark.position.y -= 243 * age * age;
      spark.material.opacity = 1 - age / life;
    });
  }
}

/** Clay rolls out of the slipstream. Muzzle impacts have less lift than the jump jets. */
function dust(s: FilmSet, x: number, z: number, at: number, size: number) {
  const random = dice(Math.round(x * 10 + z));
  for (let i = 0; i < 12; i++) {
    const cloud = s.add(drawn('cloud', random() * 71, i % 2 ? '#e9a271' : '#bd5b42'));
    const angle = i * 2.4,
      life = 0.44 + random() * 0.65,
      delay = random() * 0.11,
      r = size * (0.57 + random());
    s.tick(({ t }) => {
      const u = (t - at - delay) / life;
      cloud.visible = u > 0 && u < 1;
      if (!cloud.visible) return;
      const radius = r * Math.sqrt(u);
      cloud.position.set(x + radius * cos(angle) + 24 * u, dryWash(x, z) + u * r * 0.36, z + radius * sin(angle));
      cloud.material.uniforms.uK!.value = u;
      cloud.material.uniforms.uSize!.value = r * (0.36 + u * 0.94);
    });
  }
}

/** The first swordsman closes and springs back under fire. Keep the pair at
 * the simulation's starting positions on either side of the capsule at the cut. */
function attacker(s: FilmSet, side: number, start: number) {
  const soldier = enemyBody('warden');
  const actor = s.add(new THREE.Group());
  actor.name = 'Crater guard';
  actor.add(soldier.root);
  s.tick(({ t }, dt) => {
    const now = t + start;
    const rush = smoothstep(now, 8.11, 8.97);
    const retreat = clamp((now - 10.36) / 1.46, 0, 1);
    const extend = side < 0 ? rush - smoothstep(retreat, 0, 1) : 0;
    const x = 170 * side + extend * 46,
      z = 60 + extend * 429;
    const vault = side < 0 ? 144 * 4 * retreat * (1 - retreat) : 0;
    actor.position.set(x, dryWash(x, z) + vault, z);
    actor.rotation.y = -PI / 2 - side * 0.24 + extend * (-0.29 + 0.59 * smoothstep(now, 9.12, 9.94));
    let state: BodyState = { act: 'rest', pose: 'challenge', k: 1, speed: 0, aim: 0 };
    if (side < 0) {
      if (now >= 7.71 && now < 8.76) state = { ...state, act: 'wind', pose: 'thrust', k: (now - 7.71) / 1.05 };
      if (now >= 8.76 && now < 9.38) state = { ...state, act: 'act', pose: 'thrust', k: (now - 8.76) / 0.62 };
      if (retreat > 0 && retreat < 1) state.k = 0.37 + 0.63 * smoothstep(retreat, 0.37, 0.92);
      if (now > 12.12) actor.rotation.y -= 0.36 * sin(min(1, (now - 12.12) / 0.53) * PI);
    } else state.k = 0.83 + 0.17 * smoothstep(now, 7.42, 8.12);
    soldier.pose(now + side, dt, state);
  });
  return soldier;
}

/** One continuous action across four cameras. The pilot who reached the rim leads. */
export function duel(s: FilmSet, cut: Cut, pilot: Pick<Player, 'hero' | 'slot'> = { hero: 'kaito', slot: 0 }) {
  const { beacon } = crashSite(s, true);
  const start = CRATER_CUTS[cut];
  s.drift(118, [1050, 390, 990], 1.87, '#ffbf70', [104, -12, -3], 160);
  const rig = strider(pilot.hero, slotColor(pilot.slot));
  rig.root.name = 'Strider';
  s.add(rig.root);
  s.tick(({ t }, dt) => {
    const now = t + start;
    const leap = clamp((now - 8.54) / (9.76 - 8.54), 0, 1);
    const across = smoothstep(leap, 0, 1);
    const x = -128 * (1 - across),
      z = 600 + 87 * across;
    const air = leap > 0 && leap < 1 ? sin(leap * PI) : 0;
    const kick = 0.15 * sin(smoothstep(now, 9.76, 10.27) * PI);
    rig.root.position.set(x, dryWash(x, z) + 60 * air, z);
    rig.root.rotation.set(0, PI / 2 + 0.52 * across - 0.26 * smoothstep(now, 10.52, 11.88), -0.16 * air - kick, 'YXZ');
    const aim = 0.35 - 0.53 * smoothstep(now, 7.34, 7.87) + 0.18 * smoothstep(now, 8.12, 8.52);
    rig.pose(now, dt, { speed: 0, leap: air ? leap : 0, fire: 0, limp: false, lean: 0, aim });
    rig.pilot.setMood(now < 7.39 ? 'open' : now < 7.47 ? 'shut' : 'angry');
    beacon.material.opacity = 0.46 + 0.25 * cos(4 * now);
  });
  if (cut === 'cockpit') {
    const instruments = s.add(new THREE.PointLight('#b5eaff', 1200, 108), -133, 168, 550);
    s.tick(({ t }) => (instruments.intensity = 1200 + 380 * smoothstep(t, 0.21, 0.34)));
    s.roll = 0.052;
    s.cam([-9, 193, 449], [-73, 165, 474], [-128, 147, 600], [-128, 158, 597], 30);
    return;
  }
  const lead = attacker(s, -1, start);
  attacker(s, 1, start);
  if (cut === 'evade') {
    s.cam([652, 110, 418], [491, 114, 599], [-63, 127, 362], [-47, 136, 570], 44);
    s.roll = -0.039;
    dust(s, -170, 60, 8.13 - start, 61);
    dust(s, -128, 600, 8.59 - start, 70);
    dust(s, -124, 489, 8.96 - start, 59);
    dust(s, 0, 687, 9.76 - start, 82);
    s.jolt(8.92 - start, 0.47)
      .jolt(9.76 - start, 0.64)
      .rays(8.42 - start, 0.57, 0.24, 0, [-123, 102, 512]);
  } else {
    const blade = marks(lead.root, 'edge')[0]!;
    if (cut === 'counterfire') {
      s.cam([-193, 167, 1015], [-139, 158, 920], [-66, 161, 441], [-94, 98, 255], 45);
      dust(s, -124, 489, 10.36 - start, 62);
      dust(s, 0, 687, 9.76 - start, 82);
    } else {
      s.cam([-335, 79, 306], [-266, 89, 384], [-162, 105, 96], [-112, 95, 78], 39);
      s.roll = -0.04;
      s.jolt(12.12 - start, 0.76);
    }
    dust(s, -170, 60, 11.82 - start, 54);
    crossfire(s, start, marks(rig.root, 'gun'), blade);
  }
}
