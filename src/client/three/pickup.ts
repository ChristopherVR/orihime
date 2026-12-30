import * as THREE from 'three';
import { clamp } from '../../sim/math.ts';
import type { Effects } from './fx.ts';
import { shuttle } from './ships.ts';
import { LAUNCH_YAW } from './outpost.ts';
import { glowTexture, Plume } from './toon.ts';

export const LAUNCH_SECONDS = 4;
const ease = THREE.MathUtils.smoothstep;

/** The Striders disembarked through the tailgate. Pull it in before lifting off,
 * then clear the rim before banking away from the route to the relay. */
function depart(k: number) {
  const climb = Math.max(0, k - .24);
  const run = Math.max(0, k - .36);
  const turn = ease(k, .29, .83);
  return {
    dx: 6275 * run * run, dz: -4020 * run * run,
    h: 1582 * climb * climb, yaw: LAUNCH_YAW + .15 * turn,
    bank: -.24 * Math.sin(turn * Math.PI), pitch: .18 * turn,
    thrust: ease(k, .34, .51), lift: ease(k, .13, .31) * (1 - ease(k, .43, .61)),
    ramp: 1 - ease(k, .04, .23),
  };
}

/** Brake over the ridge and turn the tailgate towards the crew. The
 * simulation supplies k, including for pilots joining during the pickup. */
function approach(k: number) {
  const pass = Math.max(0, 1 - k / .72) ** 2;
  const high = Math.max(0, 1 - k / .76);
  return {
    dx: -1480 * pass, dz: 430 * pass,
    h: high * (190 + high * 208), yaw: .21 + 1.29 * ease(k, .16, .71),
    bank: 0, pitch: .085 * Math.sin(Math.PI * pass),
    thrust: k >= .51 ? 0 : pass, lift: ease(k, .16, .5) * (1 - ease(k, .71, .8)),
    ramp: ease(k, .79, 1),
  };
}

export function blueOne(fx: Effects, x: number, z: number, leg: 'launch' | 'pickup') {
  const root = new THREE.Group();
  const ship = shuttle();
  const size = 6;
  ship.root.name = 'Blue One';
  ship.root.scale.setScalar(size);
  const jets = [-25, 25].map(side => {
    const jet = new Plume(34, 14, '#7ddcff');
    jet.root.position.set(-9, -8, side);
    jet.root.rotation.z = Math.PI / 2;
    ship.root.add(jet.root);
    return jet;
  });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
    map: glowTexture('dot'), color: '#190e1e', transparent: true, depthWrite: false,
  }));
  shadow.rotation.x = -Math.PI / 2;
  root.add(shadow, ship.root);
  const flight = leg === 'launch' ? depart : approach;
  const ground = 7;
  let lastPuff = -1;
  const foot = new THREE.Vector3();
  function set(t: number, k: number) {
    const { dx, dz, h, yaw, bank, pitch, thrust, lift, ramp } = flight(k);
    ship.root.position.set(x + dx, ground + 19 * size + h, z + dz);
    ship.root.rotation.set(bank, yaw, pitch, 'YXZ');
    ship.pose(t, { thrust, power: 0, aim: 0, limp: thrust === 0 });
    ship.ramp(ramp, (ground - 3) / size);
    const high = clamp(h / 320, 0, 1);
    shadow.position.set(ship.root.position.x, ground + 2, ship.root.position.z);
    shadow.scale.set(810 - 210 * high, 710 - 180 * high, 1);
    shadow.material.opacity = .94 * (1 - high);
    shadow.rotation.z = yaw;

    // Ground effect tracks the two nozzles. Count emissions on the mission
    // clock so neither a paused screen nor a high-refresh display adds dust.
    const puff = Math.floor(k * 100);
    for (const jet of jets) {
      jet.set(lift * clamp((h + 44) / 116, 0, 1), t);
      if (puff === lastPuff || lift < .05 || h > 110) continue;
      ship.root.localToWorld(foot.copy(jet.root.position));
      fx.spark('smoke', foot.x, 13, foot.z, {
        n: 2, speed: 360, flat: true, up: 55, drag: 1.8, life: .72, size: 62, to: 1.9,
        jitter: 24, color: '#db8c5f', alpha: .61 * (1 - h / 110) * lift,
      });
    }
    lastPuff = puff;
  }
  function dispose() {
    shadow.geometry.dispose();
    shadow.material.dispose();
    // The hull shares baked geometry, but the four exhaust plumes own materials.
    const materials = new Set<THREE.Material>();
    ship.root.traverse(o => {
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) materials.add(o.material);
    });
    for (const m of materials) m.dispose();
  }
  return { root, set, dispose };
}
